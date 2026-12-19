import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration coverage for all runtime TypeORM entities beyond the core baseline
 * (`1690000000000-create-core-tables.ts`) and existing feature migrations
 * (`contents`, `achievement`, `player_achievement`, `wallet_challenges`,
 * `wallet_sessions`) (issue #1203).
 *
 * Ensures every entity loaded via `autoLoadEntities: true` has deterministic,
 * migration-managed DDL so production deployments can run strictly with
 * `synchronize: false`.
 */
export class CreateRemainingRuntimeTables1745000000000
  implements MigrationInterface
{
  name = 'CreateRemainingRuntimeTables1745000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── Enum types (idempotent DO blocks) ──────────────────────────────
    const enums: Array<[string, string[]]> = [
      ['activity_type_enum', ['LOGIN', 'PUZZLE_ATTEMPT', 'NFT_MINT']],
      ['admins_role_enum', ['ADMIN', 'SUPERADMIN']],
      ['feedback_targettype_enum', ['Puzzle', 'App', 'Education']],
      [
        'in_app_notifications_type_enum',
        ['reward', 'puzzle', 'announcement', 'general', 'system'],
      ],
      [
        'milestone_templates_category_enum',
        ['puzzle', 'streak', 'social', 'engagement', 'special'],
      ],
      [
        'milestone_templates_milestonetype_enum',
        [
          'count_based',
          'streak_based',
          'time_based',
          'percentage_based',
          'custom',
        ],
      ],
      [
        'user_progress_category_enum',
        ['puzzle', 'streak', 'social', 'engagement', 'special'],
      ],
      [
        'puzzle_matches_status_enum',
        ['pending', 'active', 'completed', 'cancelled'],
      ],
      ['puzzle_queue_status_enum', ['waiting', 'matched', 'left']],
      [
        'puzzle_queue_skilllevel_enum',
        ['beginner', 'intermediate', 'advanced', 'expert'],
      ],
      ['nft_listing_status_enum', ['listed', 'escrowed', 'sold', 'cancelled']],
      [
        'nft_trade_offer_status_enum',
        ['pending', 'accepted', 'rejected', 'outbid', 'cancelled'],
      ],
      [
        'category_puzzles_difficulty_enum',
        ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'],
      ],
      [
        'puzzle_reviews_reviewtype_enum',
        ['rating_only', 'review_with_rating', 'detailed_review'],
      ],
      [
        'puzzle_reviews_status_enum',
        ['pending', 'approved', 'rejected', 'flagged', 'deleted'],
      ],
      [
        'review_moderation_action_enum',
        ['approve', 'reject', 'delete', 'flag', 'unflag', 'edit'],
      ],
      [
        'review_moderation_reason_enum',
        [
          'inappropriate_content',
          'spam',
          'off_topic',
          'personal_attack',
          'fake_review',
          'duplicate',
          'low_quality',
          'language_violation',
          'other',
        ],
      ],
      [
        'puzzle_answer_attempts_outcome_enum',
        ['correct', 'incorrect', 'rate_limited', 'not_found'],
      ],
      [
        'puzzle_test_cases_testcasetype_enum',
        ['basic', 'edge_case', 'performance', 'hidden', 'sample'],
      ],
      [
        'puzzle_test_cases_validationmode_enum',
        [
          'exact_match',
          'numeric_tolerance',
          'regex_match',
          'custom_function',
          'json_deep_equal',
          'array_unordered',
        ],
      ],
      [
        'validation_results_status_enum',
        ['passed', 'failed', 'error', 'timeout', 'memory_exceeded'],
      ],
      [
        'quiz_questions_type_enum',
        ['multiple_choice', 'true_false', 'single_choice'],
      ],
      [
        'referral_bonuses_type_enum',
        ['referral_reward', 'signup_bonus', 'action_bonus'],
      ],
      ['referral_bonuses_status_enum', ['pending', 'processed', 'failed']],
      [
        'referral_invites_status_enum',
        ['pending', 'registered', 'completed', 'expired'],
      ],
      [
        'report_status_enum',
        ['OPEN', 'TRIAGED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'],
      ],
      ['prize_pool_payouts_action_enum', ['fund', 'distribute']],
      [
        'sessions_activitytype_enum',
        ['LOGIN', 'LOGOUT', 'PUZZLE_ATTEMPT', 'PUZZLE_COMPLETED'],
      ],
      [
        'streak_activities_activitytype_enum',
        ['login', 'post_created', 'comment_made', 'task_completed', 'custom'],
      ],
      ['inventory_assettype_enum', ['nft', 'badge']],
      [
        'user_settings_language_enum',
        ['en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'ja', 'ko', 'zh-CN', 'zh-TW'],
      ],
      ['user_settings_theme_enum', ['light', 'dark', 'auto']],
      [
        'user_settings_notificationfrequency_enum',
        ['immediate', 'hourly', 'daily', 'weekly', 'never'],
      ],
      ['user_settings_mastervolume_enum', ['0', '25', '50', '75', '100']],
      ['user_settings_effectsvolume_enum', ['0', '25', '50', '75', '100']],
      ['user_settings_musicvolume_enum', ['0', '25', '50', '75', '100']],
      [
        'token_history_tokentype_enum',
        ['access', 'refresh', 'reset_password', 'email_verification'],
      ],
      [
        'token_history_status_enum',
        ['active', 'expired', 'revoked', 'used'],
      ],
    ];

    for (const [enumName, values] of enums) {
      const literalList = values.map((v) => `'${v}'`).join(', ');
      await queryRunner.query(`
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = '${enumName}') THEN
            CREATE TYPE "${enumName}" AS ENUM (${literalList});
          END IF;
        END $$;
      `);
    }

    // ── Baseline table evolutions ──────────────────────────────────────
    await queryRunner.query(`
      ALTER TABLE "reward_claims"
      ADD COLUMN IF NOT EXISTS "dedupeKey" varchar(255) NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "IDX_REWARD_CLAIMS_DEDUPE_KEY"
      ON "reward_claims" ("dedupeKey")
    `);

    await queryRunner.query(`
      ALTER TABLE "puzzles"
      ADD COLUMN IF NOT EXISTS "category" varchar(100) NULL,
      ADD COLUMN IF NOT EXISTS "content" json NULL,
      ADD COLUMN IF NOT EXISTS "metadata" json NULL,
      ADD COLUMN IF NOT EXISTS "tags" text NULL
    `);

    // ── Analytics rollup table + materialized view ─────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "analytic_events" (
        "id" BIGSERIAL PRIMARY KEY,
        "user_id" text NOT NULL,
        "puzzle_id" text NOT NULL,
        "solve_time" integer NOT NULL CHECK ("solve_time" >= 0),
        "solved_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "idx_analytic_events_puzzle_id" ON "analytic_events" ("puzzle_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "idx_analytic_events_user_puzzle" ON "analytic_events" ("user_id", "puzzle_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "idx_analytic_events_user_solved_at" ON "analytic_events" ("user_id", "solved_at" DESC)',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "analytics_events" (
        "id" BIGSERIAL PRIMARY KEY,
        "user_id" text NOT NULL,
        "puzzle_id" text NOT NULL,
        "solve_time" integer NOT NULL CHECK ("solve_time" >= 0),
        "solved_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE MATERIALIZED VIEW IF NOT EXISTS "puzzle_stats_mv" AS
      SELECT
        "puzzle_id",
        COUNT(*)::bigint AS "solve_count",
        COUNT(*)::bigint AS "attempts",
        COALESCE(SUM("solve_time"), 0)::bigint AS "total_solve_time",
        MAX("solved_at") AS "last_solved"
      FROM "analytic_events"
      GROUP BY "puzzle_id"
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "idx_puzzle_stats_mv_puzzle_id" ON "puzzle_stats_mv" ("puzzle_id")',
    );

    // ── activity ───────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "activity" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NULL,
        "type" "activity_type_enum" NOT NULL,
        "metadata" jsonb NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "FK_ACTIVITY_USER" FOREIGN KEY ("userId")
          REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);

    // ── admins ─────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "admins" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "email" varchar NOT NULL,
        "password" varchar NOT NULL,
        "role" "admins_role_enum" NOT NULL DEFAULT 'ADMIN',
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_ADMINS_EMAIL" UNIQUE ("email")
      )
    `);

    // ── analytic ───────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "analytic" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "event" varchar NOT NULL,
        "metadata" jsonb NULL,
        "createdAt" timestamp NOT NULL DEFAULT now()
      )
    `);

    // ── api_keys ───────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "api_keys" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "key" varchar NOT NULL,
        "ownerLabel" varchar NOT NULL,
        "status" varchar NOT NULL DEFAULT 'active',
        "expiresAt" timestamp NULL,
        "monthlyRequestQuota" integer NOT NULL DEFAULT 1000,
        "requestsThisMonth" integer NOT NULL DEFAULT 0,
        "rateLimitPerMinute" integer NOT NULL DEFAULT 100,
        "scopedEndpoints" text NULL,
        "isAdmin" boolean NOT NULL DEFAULT false,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_API_KEYS_KEY" UNIQUE ("key")
      )
    `);

    // ── audit_logs ─────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "audit_logs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" varchar(128) NOT NULL,
        "action" varchar NOT NULL,
        "timestamp" timestamp NOT NULL DEFAULT now(),
        "meta" json NULL
      )
    `);

    // ── badges & user_badges ───────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "badges" (
        "id" SERIAL PRIMARY KEY,
        "title" varchar NOT NULL,
        "description" varchar NULL,
        "iconUrl" varchar NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_badges" (
        "id" SERIAL PRIMARY KEY,
        "userId" varchar(128) NOT NULL,
        "badgeId" integer NULL,
        "awardedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "FK_USER_BADGES_BADGE" FOREIGN KEY ("badgeId")
          REFERENCES "badges" ("id") ON DELETE CASCADE
      )
    `);

    // ── content_ratings ────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "content_ratings" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" varchar(128) NOT NULL,
        "contentId" varchar NOT NULL,
        "rating" integer NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_CONTENT_RATINGS_USER_CONTENT" UNIQUE ("userId", "contentId")
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_CONTENT_RATINGS_USER" ON "content_ratings" ("userId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_CONTENT_RATINGS_CONTENT" ON "content_ratings" ("contentId")',
    );

    // ── daily_reward_logs ──────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "daily_reward_logs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" varchar(128) NOT NULL,
        "streak" integer NOT NULL DEFAULT 1,
        "timestamp" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_DAILY_REWARD_LOGS_USER" ON "daily_reward_logs" ("userId")',
    );

    // ── indexed_events ─────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "indexed_events" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "contractId" varchar(128) NOT NULL,
        "topic" varchar(128) NOT NULL,
        "topics" jsonb NULL,
        "payload" jsonb NULL,
        "rawXdr" text NULL,
        "ledgerSequence" bigint NOT NULL,
        "txHash" varchar(128) NULL,
        "schemaVersion" smallint NOT NULL DEFAULT 1,
        "isBackfill" boolean NOT NULL DEFAULT false,
        "indexedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_INDEXED_EVENTS_CONTRACT_LEDGER" ON "indexed_events" ("contractId", "ledgerSequence")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_INDEXED_EVENTS_TOPIC_TIME" ON "indexed_events" ("topic", "indexedAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_INDEXED_EVENTS_SCHEMA_CONTRACT" ON "indexed_events" ("schemaVersion", "contractId")',
    );

    // ── feedback ───────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "feedback" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "rating" integer NOT NULL,
        "comment" text NULL,
        "targetType" "feedback_targettype_enum" NOT NULL,
        "userId" uuid NULL,
        "targetId" uuid NULL,
        "isAnonymous" boolean NOT NULL DEFAULT false,
        "metadata" json NULL,
        "isResolved" boolean NOT NULL DEFAULT false,
        "adminNotes" text NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_FEEDBACK_TARGET_CREATED" ON "feedback" ("targetType", "createdAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_FEEDBACK_RATING_CREATED" ON "feedback" ("rating", "createdAt")',
    );

    // ── geostat ────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "geostat" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "ipAddress" varchar NOT NULL,
        "country" varchar NOT NULL,
        "timestamp" timestamp NOT NULL DEFAULT now()
      )
    `);

    // ── hint ───────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "hint" (
        "id" SERIAL PRIMARY KEY,
        "puzzleId" varchar NOT NULL,
        "content" varchar NOT NULL,
        "unlockTimeInMinutes" integer NOT NULL
      )
    `);

    // ── in_app_notifications ───────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "in_app_notifications" (
        "id" SERIAL PRIMARY KEY,
        "title" varchar(200) NOT NULL,
        "message" text NOT NULL,
        "type" "in_app_notifications_type_enum" NOT NULL DEFAULT 'general',
        "isRead" boolean NOT NULL DEFAULT false,
        "recipientUserId" integer NULL,
        "isArchived" boolean NOT NULL DEFAULT false,
        "readAt" timestamp NULL,
        "archivedAt" timestamp NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_IN_APP_NOTIF_RECIPIENT_READ" ON "in_app_notifications" ("recipientUserId", "isRead")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_IN_APP_NOTIF_TYPE" ON "in_app_notifications" ("type")',
    );

    // ── maintenance_config ─────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "maintenance_config" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "isMaintenanceMode" boolean NOT NULL DEFAULT false,
        "maintenanceMessage" text NULL,
        "scheduledStart" timestamp NULL,
        "scheduledEnd" timestamp NULL,
        "enabledBy" uuid NULL,
        "enabledByUsername" varchar(100) NULL,
        "reason" text NULL,
        "allowedRoutes" json NULL,
        "allowedUserIds" json NULL,
        "blockApiRoutes" boolean NOT NULL DEFAULT true,
        "blockWebRoutes" boolean NOT NULL DEFAULT true,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);

    // ── milestone_templates, user_milestones, user_progress ────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "milestone_templates" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "title" varchar(100) NOT NULL,
        "description" text NOT NULL,
        "category" "milestone_templates_category_enum" NOT NULL DEFAULT 'puzzle',
        "milestoneType" "milestone_templates_milestonetype_enum" NOT NULL DEFAULT 'count_based',
        "requiredCount" integer NULL,
        "requiredStreak" integer NULL,
        "requiredDays" integer NULL,
        "requiredPercentage" numeric(5, 2) NULL,
        "customCriteria" text NULL,
        "points" integer NOT NULL DEFAULT 0,
        "badgeIcon" varchar(50) NULL,
        "badgeColor" varchar(20) NULL,
        "sortOrder" integer NOT NULL DEFAULT 0,
        "isActive" boolean NOT NULL DEFAULT true,
        "isHidden" boolean NOT NULL DEFAULT false,
        "metadata" text NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_MILESTONE_TEMPLATES_CAT_ACTIVE" ON "milestone_templates" ("category", "isActive")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_MILESTONE_TEMPLATES_TYPE" ON "milestone_templates" ("milestoneType")',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_milestones" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "milestoneTemplateId" uuid NOT NULL,
        "achievedAt" timestamp NOT NULL,
        "achievedValue" integer NULL,
        "achievementContext" text NULL,
        "isNotified" boolean NOT NULL DEFAULT false,
        "isViewed" boolean NOT NULL DEFAULT false,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_USER_MILESTONES_USER_TEMPLATE" UNIQUE ("userId", "milestoneTemplateId"),
        CONSTRAINT "FK_USER_MILESTONES_TEMPLATE" FOREIGN KEY ("milestoneTemplateId")
          REFERENCES "milestone_templates" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_USER_MILESTONES_USER" ON "user_milestones" ("userId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_USER_MILESTONES_ACHIEVED" ON "user_milestones" ("achievedAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_USER_MILESTONES_TEMPLATE" ON "user_milestones" ("milestoneTemplateId")',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_progress" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "category" "user_progress_category_enum" NOT NULL,
        "progressKey" varchar(100) NOT NULL,
        "currentValue" integer NOT NULL DEFAULT 0,
        "totalValue" integer NOT NULL DEFAULT 0,
        "lastUpdated" date NULL,
        "metadata" text NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_USER_PROGRESS_KEY" UNIQUE ("userId", "category", "progressKey")
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_USER_PROGRESS_USER" ON "user_progress" ("userId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_USER_PROGRESS_CATEGORY" ON "user_progress" ("category")',
    );

    // ── puzzle_matches & puzzle_queue ──────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_matches" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "playerIds" json NOT NULL,
        "playerUsernames" json NOT NULL,
        "status" "puzzle_matches_status_enum" NOT NULL DEFAULT 'pending',
        "gameMode" varchar(50) NOT NULL,
        "skillLevel" varchar(20) NOT NULL,
        "averageWaitTime" integer NOT NULL DEFAULT 0,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "startedAt" timestamp NULL,
        "completedAt" timestamp NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_queue" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "username" varchar(100) NOT NULL,
        "status" "puzzle_queue_status_enum" NOT NULL DEFAULT 'waiting',
        "skillLevel" "puzzle_queue_skilllevel_enum" NOT NULL DEFAULT 'beginner',
        "gameMode" varchar(50) NULL,
        "waitTime" integer NOT NULL DEFAULT 0,
        "matchId" uuid NULL,
        "preferences" json NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "matchedAt" timestamp NULL,
        "leftAt" timestamp NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_QUEUE_STATUS_SKILL" ON "puzzle_queue" ("status", "skillLevel")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_QUEUE_USER" ON "puzzle_queue" ("userId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_QUEUE_CREATED" ON "puzzle_queue" ("createdAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_QUEUE_STATUS_CREATED" ON "puzzle_queue" ("status", "createdAt")',
    );

    // ── nft_listing & nft_trade_offer ──────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "nft_listing" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "nftId" varchar(128) NOT NULL,
        "name" varchar(255) NOT NULL,
        "imageUrl" text NULL,
        "description" text NULL,
        "sellerId" varchar(128) NOT NULL,
        "price" numeric(18, 7) NOT NULL,
        "status" "nft_listing_status_enum" NOT NULL DEFAULT 'listed',
        "buyerId" varchar(128) NULL,
        "escrowAccount" varchar(128) NULL,
        "escrowedAt" timestamptz NULL,
        "escrowReleasedAt" timestamptz NULL,
        "feeCharged" numeric(18, 7) NULL,
        "sellerProceeds" numeric(18, 7) NULL,
        "soldPrice" numeric(18, 7) NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_NFT_LISTING_SELLER_STATUS" ON "nft_listing" ("sellerId", "status")',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "nft_trade_offer" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "listingId" uuid NOT NULL,
        "offerorId" varchar(128) NOT NULL,
        "amount" numeric(18, 7) NOT NULL,
        "status" "nft_trade_offer_status_enum" NOT NULL DEFAULT 'pending',
        "respondedAt" timestamptz NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_NFT_TRADE_OFFER_LISTING_STATUS" ON "nft_trade_offer" ("listingId", "status")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_NFT_TRADE_OFFER_OFFEROR" ON "nft_trade_offer" ("offerorId")',
    );

    // ── outbox_events ──────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "outbox_events" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "type" varchar NOT NULL,
        "payload" jsonb NOT NULL,
        "status" varchar NOT NULL DEFAULT 'PENDING',
        "error" varchar NULL,
        "attempts" integer NOT NULL DEFAULT 0,
        "nextAttemptAt" timestamp NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "processedAt" timestamp NULL
      )
    `);

    // ── progress ───────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "progress" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "completedPuzzles" integer NOT NULL DEFAULT 0,
        "totalPuzzles" integer NOT NULL DEFAULT 0,
        "percentComplete" double precision NOT NULL DEFAULT 0,
        "lastUpdated" timestamp NOT NULL DEFAULT now(),
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_PROGRESS_USER_ID" UNIQUE ("userId")
      )
    `);

    // ── promo_codes & promo_code_redemptions ───────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "promo_codes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "code" varchar NOT NULL,
        "description" varchar NULL,
        "expiresAt" timestamp NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_PROMO_CODES_CODE" UNIQUE ("code")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "promo_code_redemptions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "promoCodeId" uuid NULL,
        "userId" uuid NULL,
        "redeemedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_PROMO_CODE_REDEMPTIONS_CODE_USER" UNIQUE ("promoCodeId", "userId"),
        CONSTRAINT "FK_PROMO_REDEMPTION_CODE" FOREIGN KEY ("promoCodeId")
          REFERENCES "promo_codes" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_PROMO_REDEMPTION_USER" FOREIGN KEY ("userId")
          REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);

    // ── puzzle_access_logs ─────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_access_logs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" varchar(128) NOT NULL,
        "puzzleId" varchar NOT NULL,
        "accessTimestamp" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_ACCESS_LOGS_USER" ON "puzzle_access_logs" ("userId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_ACCESS_LOGS_PUZZLE" ON "puzzle_access_logs" ("puzzleId")',
    );

    // ── categories, category_puzzles, puzzle_categories ────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "categories" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" varchar(100) NOT NULL,
        "description" text NULL,
        "slug" varchar(100) NOT NULL,
        "icon" varchar(10) NULL,
        "color" varchar(7) NULL,
        "isActive" boolean NOT NULL DEFAULT true,
        "sortOrder" integer NOT NULL DEFAULT 0,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_CATEGORIES_NAME" UNIQUE ("name"),
        CONSTRAINT "UQ_CATEGORIES_SLUG" UNIQUE ("slug")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "category_puzzles" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "title" varchar(200) NOT NULL,
        "description" text NOT NULL,
        "difficulty" "category_puzzles_difficulty_enum" NOT NULL DEFAULT 'BEGINNER',
        "points" integer NOT NULL DEFAULT 10,
        "isActive" boolean NOT NULL DEFAULT true,
        "estimatedTime" integer NOT NULL DEFAULT 15,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_categories" (
        "category_id" uuid NOT NULL,
        "puzzle_id" uuid NOT NULL,
        PRIMARY KEY ("category_id", "puzzle_id"),
        CONSTRAINT "FK_PUZZLE_CATEGORIES_CATEGORY" FOREIGN KEY ("category_id")
          REFERENCES "categories" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT "FK_PUZZLE_CATEGORIES_PUZZLE" FOREIGN KEY ("puzzle_id")
          REFERENCES "category_puzzles" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_CATEGORIES_CATEGORY" ON "puzzle_categories" ("category_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_CATEGORIES_PUZZLE" ON "puzzle_categories" ("puzzle_id")',
    );

    // ── puzzle_dependencies ────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_dependencies" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "puzzle_id" varchar NOT NULL,
        "depends_on_puzzle_id" varchar NOT NULL,
        "isRequired" boolean NOT NULL DEFAULT true,
        "description" text NULL,
        "created_at" timestamp NOT NULL DEFAULT now(),
        "updated_at" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_PUZZLE_DEPS_UNIQUE" ON "puzzle_dependencies" ("puzzle_id", "depends_on_puzzle_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_DEPS_PUZZLE" ON "puzzle_dependencies" ("puzzle_id")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_DEPS_DEPENDS_ON" ON "puzzle_dependencies" ("depends_on_puzzle_id")',
    );

    // ── draft_puzzles ──────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "draft_puzzles" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "title" varchar NOT NULL,
        "description" varchar NULL,
        "content" jsonb NOT NULL,
        "createdBy" varchar NOT NULL,
        "status" varchar NOT NULL DEFAULT 'draft',
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);

    // ── forked_puzzles ─────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "forked_puzzles" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "originalPuzzleId" varchar NOT NULL,
        "forkedFromVersion" integer NOT NULL,
        "title" varchar NOT NULL,
        "content" jsonb NOT NULL,
        "forkedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_FORKED_PUZZLES_ORIGINAL" ON "forked_puzzles" ("originalPuzzleId")',
    );

    // ── puzzle_reviews & review_moderation ─────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_reviews" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "puzzleId" uuid NOT NULL,
        "userId" uuid NULL,
        "username" varchar(100) NULL,
        "rating" integer NOT NULL,
        "reviewText" text NULL,
        "reviewType" "puzzle_reviews_reviewtype_enum" NOT NULL DEFAULT 'rating_only',
        "status" "puzzle_reviews_status_enum" NOT NULL DEFAULT 'pending',
        "isAnonymous" boolean NOT NULL DEFAULT false,
        "isEdited" boolean NOT NULL DEFAULT false,
        "editedAt" timestamp NULL,
        "metadata" json NULL,
        "moderationInfo" json NULL,
        "tags" text NULL,
        "helpfulCount" integer NOT NULL DEFAULT 0,
        "reportCount" integer NOT NULL DEFAULT 0,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_PUZZLE_REVIEWS_USER_PUZZLE" ON "puzzle_reviews" ("userId", "puzzleId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_REVIEWS_PUZZLE_STATUS" ON "puzzle_reviews" ("puzzleId", "status", "createdAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_REVIEWS_STATUS_CREATED" ON "puzzle_reviews" ("status", "createdAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_REVIEWS_RATING_CREATED" ON "puzzle_reviews" ("rating", "createdAt")',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "review_moderation" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "reviewId" uuid NOT NULL,
        "moderatorId" uuid NOT NULL,
        "action" "review_moderation_action_enum" NOT NULL,
        "reason" "review_moderation_reason_enum" NULL,
        "notes" text NULL,
        "previousData" json NULL,
        "isAutoModeration" boolean NOT NULL DEFAULT false,
        "createdAt" timestamp NOT NULL DEFAULT now()
      )
    `);

    // ── puzzle_answer_attempts ─────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_answer_attempts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "puzzleId" uuid NULL,
        "playerId" varchar(128) NULL,
        "answerHash" varchar(64) NOT NULL,
        "ipAddress" varchar(45) NULL,
        "userAgent" varchar(512) NULL,
        "outcome" "puzzle_answer_attempts_outcome_enum" NOT NULL,
        "durationMs" integer NOT NULL DEFAULT 0,
        "createdAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_ATTEMPTS_PUZZLE" ON "puzzle_answer_attempts" ("puzzleId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_ATTEMPTS_PLAYER" ON "puzzle_answer_attempts" ("playerId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_ATTEMPTS_PLAYER_PUZZLE_CREATED" ON "puzzle_answer_attempts" ("playerId", "puzzleId", "createdAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_ATTEMPTS_IP_CREATED" ON "puzzle_answer_attempts" ("ipAddress", "createdAt")',
    );

    // ── puzzle_submission ──────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_submission" (
        "id" SERIAL PRIMARY KEY,
        "playerId" varchar NOT NULL,
        "puzzleId" varchar NOT NULL,
        "answer" varchar NOT NULL,
        "isCorrect" boolean NOT NULL DEFAULT false,
        "attemptCount" integer NOT NULL DEFAULT 1,
        "timestamp" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_SUBMISSION_PLAYER_PUZZLE" ON "puzzle_submission" ("playerId", "puzzleId")',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_PUZZLE_SUBMISSION_ATTEMPT_UNIQUE" ON "puzzle_submission" ("playerId", "puzzleId", "attemptCount")',
    );

    // ── puzzle_test_cases & validation_results ─────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_test_cases" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "puzzleId" uuid NOT NULL,
        "title" varchar(255) NOT NULL,
        "description" text NULL,
        "testCaseType" "puzzle_test_cases_testcasetype_enum" NOT NULL DEFAULT 'basic',
        "validationMode" "puzzle_test_cases_validationmode_enum" NOT NULL DEFAULT 'exact_match',
        "input" json NOT NULL,
        "expectedOutput" json NOT NULL,
        "validationConfig" json NULL,
        "weight" integer NOT NULL DEFAULT 1,
        "timeoutMs" integer NOT NULL DEFAULT 1000,
        "memoryLimitMB" integer NOT NULL DEFAULT 128,
        "isActive" boolean NOT NULL DEFAULT true,
        "isHidden" boolean NOT NULL DEFAULT false,
        "isSample" boolean NOT NULL DEFAULT false,
        "executionOrder" integer NOT NULL DEFAULT 0,
        "metadata" json NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_TEST_CASES_PUZZLE_ACTIVE" ON "puzzle_test_cases" ("puzzleId", "isActive")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_TEST_CASES_PUZZLE_TYPE" ON "puzzle_test_cases" ("puzzleId", "testCaseType")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_TEST_CASES_ACTIVE_CREATED" ON "puzzle_test_cases" ("isActive", "createdAt")',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "validation_results" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "puzzleId" uuid NOT NULL,
        "userId" uuid NULL,
        "testCaseId" uuid NOT NULL,
        "status" "validation_results_status_enum" NOT NULL,
        "submittedAnswer" json NOT NULL,
        "actualOutput" json NOT NULL,
        "expectedOutput" json NOT NULL,
        "executionTimeMs" integer NOT NULL,
        "memoryUsageMB" double precision NOT NULL DEFAULT 0,
        "score" double precision NOT NULL DEFAULT 0,
        "errorMessage" text NULL,
        "validationDetails" json NULL,
        "createdAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_VALIDATION_RESULTS_USER_PUZZLE" ON "validation_results" ("userId", "puzzleId", "createdAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_VALIDATION_RESULTS_PUZZLE_STATUS" ON "validation_results" ("puzzleId", "status")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_VALIDATION_RESULTS_CREATED" ON "validation_results" ("createdAt")',
    );

    // ── puzzle_translations ────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_translations" (
        "id" SERIAL PRIMARY KEY,
        "puzzleId" uuid NULL,
        "language" varchar NOT NULL,
        "title" text NOT NULL,
        "description" text NOT NULL,
        CONSTRAINT "UQ_PUZZLE_TRANSLATIONS_PUZZLE_LANG" UNIQUE ("puzzleId", "language"),
        CONSTRAINT "FK_PUZZLE_TRANSLATIONS_PUZZLE" FOREIGN KEY ("puzzleId")
          REFERENCES "puzzles" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PUZZLE_TRANSLATIONS_LANG" ON "puzzle_translations" ("language")',
    );

    // ── puzzle_versions ────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "puzzle_versions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "puzzleId" varchar NOT NULL,
        "version" integer NOT NULL,
        "title" varchar NOT NULL,
        "content" jsonb NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_PUZZLE_VERSIONS_PUZZLE_VER" ON "puzzle_versions" ("puzzleId", "version")',
    );

    // ── quizzes, quiz_questions, quiz_options ──────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "quizzes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "title" varchar(255) NOT NULL,
        "description" text NULL,
        "topic" varchar(100) NULL,
        "timeLimit" integer NOT NULL DEFAULT 60,
        "passingScore" integer NOT NULL DEFAULT 0,
        "isActive" boolean NOT NULL DEFAULT true,
        "randomizeQuestions" boolean NOT NULL DEFAULT false,
        "randomizeOptions" boolean NOT NULL DEFAULT false,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "quiz_questions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "question" text NOT NULL,
        "type" "quiz_questions_type_enum" NOT NULL DEFAULT 'multiple_choice',
        "points" integer NOT NULL DEFAULT 1,
        "order" integer NOT NULL DEFAULT 0,
        "explanation" text NULL,
        "isRequired" boolean NOT NULL DEFAULT true,
        "quiz_id" uuid NOT NULL,
        CONSTRAINT "FK_QUIZ_QUESTIONS_QUIZ" FOREIGN KEY ("quiz_id")
          REFERENCES "quizzes" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "quiz_options" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "text" text NOT NULL,
        "isCorrect" boolean NOT NULL DEFAULT false,
        "order" integer NOT NULL DEFAULT 0,
        "explanation" text NULL,
        "question_id" uuid NOT NULL,
        CONSTRAINT "FK_QUIZ_OPTIONS_QUESTION" FOREIGN KEY ("question_id")
          REFERENCES "quiz_questions" ("id") ON DELETE CASCADE
      )
    `);

    // ── referral_codes, referral_invites, referral_bonuses ─────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "referral_codes" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "code" varchar(20) NOT NULL,
        "userId" uuid NOT NULL,
        "totalInvites" integer NOT NULL DEFAULT 0,
        "successfulInvites" integer NOT NULL DEFAULT 0,
        "totalBonusEarned" numeric(10, 2) NOT NULL DEFAULT 0,
        "isActive" boolean NOT NULL DEFAULT true,
        "expiresAt" timestamp NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_REFERRAL_CODES_CODE" UNIQUE ("code"),
        CONSTRAINT "FK_REFERRAL_CODES_USER" FOREIGN KEY ("userId")
          REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "referral_invites" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "referralCodeId" uuid NOT NULL,
        "email" varchar(255) NOT NULL,
        "invitedUserId" uuid NULL,
        "status" "referral_invites_status_enum" NOT NULL DEFAULT 'pending',
        "registeredAt" timestamp NULL,
        "completedAt" timestamp NULL,
        "expiresAt" timestamp NULL,
        "metadata" text NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "FK_REFERRAL_INVITES_CODE" FOREIGN KEY ("referralCodeId")
          REFERENCES "referral_codes" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_REFERRAL_INVITES_USER" FOREIGN KEY ("invitedUserId")
          REFERENCES "users" ("id") ON DELETE SET NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_REFERRAL_INVITES_EMAIL" ON "referral_invites" ("email")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_REFERRAL_INVITES_CODE" ON "referral_invites" ("referralCodeId")',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "referral_bonuses" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "referralInviteId" uuid NOT NULL,
        "type" "referral_bonuses_type_enum" NOT NULL DEFAULT 'referral_reward',
        "amount" numeric(10, 2) NOT NULL,
        "currency" varchar(10) NOT NULL DEFAULT 'USD',
        "status" "referral_bonuses_status_enum" NOT NULL DEFAULT 'pending',
        "description" text NULL,
        "processedAt" timestamp NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "FK_REFERRAL_BONUSES_USER" FOREIGN KEY ("userId")
          REFERENCES "users" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_REFERRAL_BONUSES_INVITE" FOREIGN KEY ("referralInviteId")
          REFERENCES "referral_invites" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_REFERRAL_BONUSES_USER" ON "referral_bonuses" ("userId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_REFERRAL_BONUSES_INVITE" ON "referral_bonuses" ("referralInviteId")',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_REFERRAL_BONUSES_INVITE_TYPE" ON "referral_bonuses" ("referralInviteId", "type")',
    );

    // ── report ─────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "report" (
        "id" SERIAL PRIMARY KEY,
        "puzzleId" integer NOT NULL,
        "userId" varchar(128) NOT NULL,
        "message" varchar NOT NULL,
        "status" "report_status_enum" NOT NULL DEFAULT 'OPEN',
        "assignedTo" varchar NULL,
        "adminNote" varchar NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_REPORT_PUZZLE_USER" UNIQUE ("puzzleId", "userId")
      )
    `);

    // ── prize_pools & prize_pool_payouts ───────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "prize_pools" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "season" varchar(128) NOT NULL,
        "displayName" varchar(255) NULL,
        "balance" numeric(28, 7) NOT NULL DEFAULT '0',
        "totalFunded" numeric(28, 7) NOT NULL DEFAULT '0',
        "totalDistributed" numeric(28, 7) NOT NULL DEFAULT '0',
        "distributionRules" jsonb NULL,
        "isDistributed" boolean NOT NULL DEFAULT false,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_PRIZE_POOLS_SEASON" ON "prize_pools" ("season")',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "prize_pool_payouts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "prizePoolId" uuid NOT NULL,
        "action" "prize_pool_payouts_action_enum" NOT NULL,
        "recipientAddress" varchar(128) NULL,
        "place" integer NULL,
        "amount" numeric(28, 7) NOT NULL,
        "txHash" varchar(128) NULL,
        "meta" jsonb NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "FK_PRIZE_POOL_PAYOUTS_POOL" FOREIGN KEY ("prizePoolId")
          REFERENCES "prize_pools" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PRIZE_POOL_PAYOUTS_POOL_CREATED" ON "prize_pool_payouts" ("prizePoolId", "createdAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_PRIZE_POOL_PAYOUTS_RECIPIENT" ON "prize_pool_payouts" ("recipientAddress")',
    );

    // ── sessions ───────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "sessions" (
        "sessionId" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "activityType" "sessions_activitytype_enum" NOT NULL,
        "startedAt" timestamp NOT NULL DEFAULT now(),
        "endedAt" timestamp NULL
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_SESSIONS_USER" ON "sessions" ("userId")',
    );

    // ── streaks & streak_activities ────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "streaks" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "currentStreak" integer NOT NULL DEFAULT 0,
        "longestStreak" integer NOT NULL DEFAULT 0,
        "lastActivityDate" date NULL,
        "streakStartDate" date NULL,
        "totalActiveDays" integer NOT NULL DEFAULT 0,
        "isActive" boolean NOT NULL DEFAULT true,
        "lastResetAt" timestamp NULL,
        "metadata" text NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_STREAKS_USER" UNIQUE ("userId")
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_STREAKS_CURRENT" ON "streaks" ("currentStreak")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_STREAKS_LAST_ACTIVITY" ON "streaks" ("lastActivityDate")',
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "streak_activities" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "streakId" uuid NOT NULL,
        "userId" uuid NOT NULL,
        "activityDate" date NOT NULL,
        "activityType" "streak_activities_activitytype_enum" NOT NULL DEFAULT 'login',
        "activityCount" integer NOT NULL DEFAULT 1,
        "description" text NULL,
        "metadata" text NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "FK_STREAK_ACTIVITIES_STREAK" FOREIGN KEY ("streakId")
          REFERENCES "streaks" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_STREAK_ACTIVITIES_UNIQUE" ON "streak_activities" ("userId", "activityDate", "activityType")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_STREAK_ACTIVITIES_STREAK" ON "streak_activities" ("streakId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_STREAK_ACTIVITIES_TYPE" ON "streak_activities" ("activityType")',
    );

    // ── time_trials ────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "time_trials" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "puzzleId" uuid NOT NULL,
        "startTime" timestamp NOT NULL,
        "endTime" timestamp NULL,
        "completed" boolean NOT NULL DEFAULT false,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_TIME_TRIALS_USER" ON "time_trials" ("userId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_TIME_TRIALS_PUZZLE" ON "time_trials" ("puzzleId")',
    );

    // ── activity_logs ──────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "activity_logs" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" varchar(128) NOT NULL,
        "actionType" varchar NOT NULL,
        "metadata" jsonb NULL,
        "timestamp" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_ACTIVITY_LOGS_USER" ON "activity_logs" ("userId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_ACTIVITY_LOGS_ACTION" ON "activity_logs" ("actionType")',
    );

    // ── user_inventory_badges, nfts, inventory ─────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_inventory_badges" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" varchar NOT NULL,
        "description" varchar NOT NULL,
        "achievementType" varchar NOT NULL,
        "iconUrl" varchar NOT NULL,
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" timestamp NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "nfts" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "name" varchar NOT NULL,
        "description" varchar NOT NULL,
        "imageUrl" varchar NOT NULL,
        "rarity" varchar NOT NULL,
        "metadata" jsonb NULL,
        "isActive" boolean NOT NULL DEFAULT true,
        "createdAt" timestamp NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "inventory" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "assetId" uuid NOT NULL,
        "assetType" "inventory_assettype_enum" NOT NULL,
        "acquiredAt" timestamp NOT NULL DEFAULT now(),
        "acquisitionContext" jsonb NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "FK_INVENTORY_USER" FOREIGN KEY ("userId")
          REFERENCES "users" ("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_INVENTORY_USER_TYPE" ON "inventory" ("userId", "assetType")',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_INVENTORY_UNIQUE_ASSET" ON "inventory" ("userId", "assetId", "assetType")',
    );

    // ── user_rank ──────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_rank" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" varchar(128) NOT NULL,
        "score" integer NOT NULL DEFAULT 0 CHECK ("score" >= 0),
        "achievements" integer NOT NULL DEFAULT 0 CHECK ("achievements" >= 0),
        "activityPoints" integer NOT NULL DEFAULT 0 CHECK ("activityPoints" >= 0),
        "rank" integer NOT NULL DEFAULT 0,
        "lastUpdated" timestamp NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "IDX_USER_RANK_USER" ON "user_rank" ("userId")',
    );

    // ── reactions ──────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "reactions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "contentId" varchar(255) NOT NULL,
        "emoji" varchar(10) NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_REACTIONS_USER_CONTENT" UNIQUE ("userId", "contentId")
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_REACTIONS_CONTENT" ON "reactions" ("contentId")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_REACTIONS_USER" ON "reactions" ("userId")',
    );

    // ── report_cards ───────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "report_cards" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" varchar(128) NOT NULL,
        "completedPuzzles" integer NOT NULL DEFAULT 0,
        "rewardsEarned" integer NOT NULL DEFAULT 0,
        "progressPercentage" numeric(5, 2) NOT NULL DEFAULT 0,
        "totalTimeSpent" integer NOT NULL DEFAULT 0,
        "streakDays" integer NOT NULL DEFAULT 0,
        "categoryBreakdown" json NULL,
        "recentAchievements" json NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_REPORT_CARDS_USER" UNIQUE ("userId")
      )
    `);

    // ── user_settings ──────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_settings" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "language" "user_settings_language_enum" NOT NULL DEFAULT 'en',
        "theme" "user_settings_theme_enum" NOT NULL DEFAULT 'auto',
        "darkMode" boolean NOT NULL DEFAULT false,
        "timezone" varchar(20) NOT NULL DEFAULT 'UTC',
        "timeFormat" varchar(10) NOT NULL DEFAULT '12h',
        "dateFormat" varchar(10) NOT NULL DEFAULT 'MM/DD/YYYY',
        "notificationsEnabled" boolean NOT NULL DEFAULT true,
        "emailNotifications" boolean NOT NULL DEFAULT true,
        "pushNotifications" boolean NOT NULL DEFAULT true,
        "smsNotifications" boolean NOT NULL DEFAULT false,
        "notificationFrequency" "user_settings_notificationfrequency_enum" NOT NULL DEFAULT 'immediate',
        "notificationTypes" json NULL,
        "masterVolume" "user_settings_mastervolume_enum" NOT NULL DEFAULT '50',
        "effectsVolume" "user_settings_effectsvolume_enum" NOT NULL DEFAULT '50',
        "musicVolume" "user_settings_musicvolume_enum" NOT NULL DEFAULT '25',
        "soundEnabled" boolean NOT NULL DEFAULT true,
        "autoSave" boolean NOT NULL DEFAULT false,
        "autoSaveInterval" integer NOT NULL DEFAULT 30,
        "showHints" boolean NOT NULL DEFAULT true,
        "skipAnimations" boolean NOT NULL DEFAULT false,
        "difficulty" varchar(20) NOT NULL DEFAULT 'normal',
        "showTimer" boolean NOT NULL DEFAULT true,
        "competitiveMode" boolean NOT NULL DEFAULT false,
        "profileVisible" boolean NOT NULL DEFAULT true,
        "showOnlineStatus" boolean NOT NULL DEFAULT true,
        "allowFriendRequests" boolean NOT NULL DEFAULT false,
        "showAchievements" boolean NOT NULL DEFAULT true,
        "shareGameStats" boolean NOT NULL DEFAULT false,
        "highContrast" boolean NOT NULL DEFAULT false,
        "largeText" boolean NOT NULL DEFAULT false,
        "reducedMotion" boolean NOT NULL DEFAULT false,
        "screenReader" boolean NOT NULL DEFAULT false,
        "textSize" integer NOT NULL DEFAULT 100,
        "customSettings" json NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_USER_SETTINGS_USER" UNIQUE ("userId")
      )
    `);

    // ── token_history ──────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "token_history" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "userId" uuid NOT NULL,
        "familyId" uuid NULL,
        "tokenHash" varchar(64) NOT NULL,
        "jti" varchar(32) NULL,
        "tokenType" "token_history_tokentype_enum" NOT NULL DEFAULT 'access',
        "status" "token_history_status_enum" NOT NULL DEFAULT 'active',
        "issuedAt" timestamp NOT NULL,
        "expiresAt" timestamp NOT NULL,
        "revokedAt" timestamp NULL,
        "revokedBy" varchar(255) NULL,
        "revocationReason" text NULL,
        "metadata" json NULL,
        "issuer" varchar(100) NULL,
        "scopes" text NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_TOKEN_HISTORY_HASH" UNIQUE ("tokenHash")
      )
    `);
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_TOKEN_HISTORY_USER_CREATED" ON "token_history" ("userId", "createdAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_TOKEN_HISTORY_USER_STATUS" ON "token_history" ("userId", "status")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_TOKEN_HISTORY_EXPIRES" ON "token_history" ("expiresAt")',
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_TOKEN_HISTORY_FAMILY_STATUS" ON "token_history" ("familyId", "status")',
    );

    // ── wallet ─────────────────────────────────────────────────────────
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "wallet" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "address" varchar NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_WALLET_ADDRESS" UNIQUE ("address")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const tables = [
      'wallet',
      'token_history',
      'user_settings',
      'report_cards',
      'reactions',
      'user_rank',
      'inventory',
      'nfts',
      'user_inventory_badges',
      'activity_logs',
      'time_trials',
      'streak_activities',
      'streaks',
      'sessions',
      'prize_pool_payouts',
      'prize_pools',
      'report',
      'referral_bonuses',
      'referral_invites',
      'referral_codes',
      'quiz_options',
      'quiz_questions',
      'quizzes',
      'puzzle_versions',
      'puzzle_translations',
      'validation_results',
      'puzzle_test_cases',
      'puzzle_submission',
      'puzzle_answer_attempts',
      'review_moderation',
      'puzzle_reviews',
      'forked_puzzles',
      'draft_puzzles',
      'puzzle_dependencies',
      'puzzle_categories',
      'category_puzzles',
      'categories',
      'puzzle_access_logs',
      'promo_code_redemptions',
      'promo_codes',
      'progress',
      'outbox_events',
      'nft_trade_offer',
      'nft_listing',
      'puzzle_queue',
      'puzzle_matches',
      'user_progress',
      'user_milestones',
      'milestone_templates',
      'maintenance_config',
      'in_app_notifications',
      'hint',
      'geostat',
      'feedback',
      'indexed_events',
      'daily_reward_logs',
      'content_ratings',
      'user_badges',
      'badges',
      'audit_logs',
      'api_keys',
      'analytic',
      'admins',
      'activity',
    ];

    for (const table of tables) {
      await queryRunner.query(`DROP TABLE IF EXISTS "${table}" CASCADE`);
    }

    await queryRunner.query('DROP MATERIALIZED VIEW IF EXISTS "puzzle_stats_mv"');
    await queryRunner.query('DROP TABLE IF EXISTS "analytics_events"');
    await queryRunner.query('DROP TABLE IF EXISTS "analytic_events"');

    await queryRunner.query(
      'ALTER TABLE "puzzles" DROP COLUMN IF EXISTS "tags", DROP COLUMN IF EXISTS "metadata", DROP COLUMN IF EXISTS "content", DROP COLUMN IF EXISTS "category"',
    );
    await queryRunner.query(
      'DROP INDEX IF EXISTS "IDX_REWARD_CLAIMS_DEDUPE_KEY"',
    );
    await queryRunner.query(
      'ALTER TABLE "reward_claims" DROP COLUMN IF EXISTS "dedupeKey"',
    );

    const enums = [
      'token_history_status_enum',
      'token_history_tokentype_enum',
      'user_settings_musicvolume_enum',
      'user_settings_effectsvolume_enum',
      'user_settings_mastervolume_enum',
      'user_settings_notificationfrequency_enum',
      'user_settings_theme_enum',
      'user_settings_language_enum',
      'inventory_assettype_enum',
      'streak_activities_activitytype_enum',
      'sessions_activitytype_enum',
      'prize_pool_payouts_action_enum',
      'report_status_enum',
      'referral_invites_status_enum',
      'referral_bonuses_status_enum',
      'referral_bonuses_type_enum',
      'quiz_questions_type_enum',
      'validation_results_status_enum',
      'puzzle_test_cases_validationmode_enum',
      'puzzle_test_cases_testcasetype_enum',
      'puzzle_answer_attempts_outcome_enum',
      'review_moderation_reason_enum',
      'review_moderation_action_enum',
      'puzzle_reviews_status_enum',
      'puzzle_reviews_reviewtype_enum',
      'category_puzzles_difficulty_enum',
      'nft_trade_offer_status_enum',
      'nft_listing_status_enum',
      'puzzle_queue_skilllevel_enum',
      'puzzle_queue_status_enum',
      'puzzle_matches_status_enum',
      'user_progress_category_enum',
      'milestone_templates_milestonetype_enum',
      'milestone_templates_category_enum',
      'in_app_notifications_type_enum',
      'feedback_targettype_enum',
      'admins_role_enum',
      'activity_type_enum',
    ];

    for (const enumName of enums) {
      await queryRunner.query(`DROP TYPE IF EXISTS "${enumName}"`);
    }
  }
}
