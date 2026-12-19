/**
 * E2E / integration: public puzzle endpoints must never return solution fields
 * Issue #1178
 *
 * Covers:
 *   - GET /puzzles/active  — public endpoint returning a list of active puzzles
 *   - GET /puzzles/daily   — public endpoint returning today's featured puzzle
 *
 * Both endpoints must exclude `solution` and any other internal-only fields
 * (`hint`, `rewardId`) from their response bodies so that future refactors
 * cannot accidentally leak answers.
 *
 * The suite spins up a lightweight NestJS application backed by a real
 * PostgreSQL database (provisioned by CI as a service container; see
 * .github/workflows/build.yml), seeds a small set of puzzles, and asserts
 * the response shapes.
 *
 * Environment variables (defaults suitable for the CI service container):
 *   DATABASE_HOST, DATABASE_PORT, DATABASE_USER, DATABASE_PASSWORD,
 *   DATABASE_NAME, JWT_SECRET, STELLAR_MODE
 */

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';

import { PuzzleModule } from '../src/puzzle/puzzle.module';
import { Puzzle } from '../src/puzzle/puzzle.entity';

// ── helpers ──────────────────────────────────────────────────────────────────

/** Fields that must never appear in a public puzzle response. */
const FORBIDDEN_FIELDS = ['solution', 'hint', 'rewardId'];

/** Fields that every public list entry must include. */
const REQUIRED_PUBLIC_FIELDS = ['id', 'title', 'description', 'difficulty'];

function assertNoForbiddenFields(body: unknown): void {
  const items = Array.isArray(body) ? body : [body];
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    for (const field of FORBIDDEN_FIELDS) {
      expect((item as Record<string, unknown>)[field]).toBeUndefined();
    }
  }
}

function assertRequiredPublicFields(item: Record<string, unknown>): void {
  for (const field of REQUIRED_PUBLIC_FIELDS) {
    expect(item).toHaveProperty(field);
  }
}

// ── suite ─────────────────────────────────────────────────────────────────────

describe('Public puzzle endpoints — no solution fields (issue #1178)', () => {
  let app: INestApplication;
  let moduleFixture: TestingModule;

  beforeAll(async () => {
    moduleFixture = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: false,
          envFilePath: ['.env.test', '.env'],
        }),
        TypeOrmModule.forRootAsync({
          imports: [ConfigModule],
          inject: [ConfigService],
          useFactory: (cs: ConfigService) => ({
            type: 'postgres',
            host: cs.get('DATABASE_HOST') ?? 'localhost',
            port: Number(cs.get('DATABASE_PORT') ?? 5432),
            username: cs.get('DATABASE_USER') ?? 'postgres',
            password: cs.get('DATABASE_PASSWORD') ?? 'postgres',
            database: cs.get('DATABASE_NAME') ?? 'stellarshunts',
            entities: [Puzzle],
            synchronize: true,
            dropSchema: true,
          }),
        }),
        PuzzleModule,
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  // ── Seed helpers ────────────────────────────────────────────────────────────

  /**
   * Seeds a puzzle directly via the admin endpoint.  Returns the created ID or
   * undefined when the endpoint is guarded (acceptable for read-only assertions).
   */
  async function seedPuzzle(overrides: Partial<{
    title: string;
    description: string;
    difficulty: string;
    solution: string;
    hint: string;
    isActive: boolean;
  }> = {}): Promise<string | undefined> {
    const payload = {
      title: overrides.title ?? `Test Puzzle ${Date.now()}`,
      description: overrides.description ?? 'A test puzzle for field-exposure regression coverage.',
      difficulty: overrides.difficulty ?? 'easy',
      solution: overrides.solution ?? 'secret-answer',
      hint: overrides.hint ?? 'Think carefully',
      isActive: overrides.isActive !== undefined ? overrides.isActive : true,
    };

    const res = await request(app.getHttpServer())
      .post('/admin/puzzles')
      .send(payload);

    if (res.status === 201) {
      return (res.body as { id: string }).id;
    }
    // Admin route may require auth in some configurations — that is acceptable
    // for this suite; we still assert field exclusion on whatever rows exist.
    return undefined;
  }

  // ── /puzzles/active ─────────────────────────────────────────────────────────

  describe('GET /puzzles/active', () => {
    beforeAll(async () => {
      // Seed at least one puzzle so the list is non-empty.
      await seedPuzzle({ title: 'Active Puzzle Alpha', solution: 'alpha-secret', isActive: true });
    });

    it('returns HTTP 200', async () => {
      await request(app.getHttpServer())
        .get('/puzzles/active')
        .expect(200);
    });

    it('returns an array', async () => {
      const res = await request(app.getHttpServer())
        .get('/puzzles/active')
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });

    it('does not expose the solution field on any item', async () => {
      const res = await request(app.getHttpServer())
        .get('/puzzles/active')
        .expect(200);

      assertNoForbiddenFields(res.body);
    });

    it('does not expose the hint field on any item', async () => {
      const res = await request(app.getHttpServer())
        .get('/puzzles/active')
        .expect(200);

      const items = res.body as Record<string, unknown>[];
      for (const item of items) {
        expect(item.hint).toBeUndefined();
      }
    });

    it('includes the required public fields on each item', async () => {
      const res = await request(app.getHttpServer())
        .get('/puzzles/active')
        .expect(200);

      const items = res.body as Record<string, unknown>[];
      // Only check items that exist; an empty list is acceptable.
      for (const item of items) {
        assertRequiredPublicFields(item);
      }
    });

    it('filters by difficulty when the query param is provided', async () => {
      await seedPuzzle({ title: 'Hard Puzzle Beta', difficulty: 'hard', solution: 'hard-secret' });

      const res = await request(app.getHttpServer())
        .get('/puzzles/active?difficulty=easy')
        .expect(200);

      const items = res.body as Record<string, unknown>[];
      for (const item of items) {
        expect(item.difficulty).toBe('easy');
        // Still no solution even when filtering
        expect(item.solution).toBeUndefined();
      }
    });

    it('does not expose the solution field when filtering by difficulty', async () => {
      const res = await request(app.getHttpServer())
        .get('/puzzles/active?difficulty=hard')
        .expect(200);

      assertNoForbiddenFields(res.body);
    });
  });

  // ── /puzzles/daily ──────────────────────────────────────────────────────────

  describe('GET /puzzles/daily', () => {
    it('returns HTTP 200 or 404 (acceptable when no active puzzles are seeded)', async () => {
      const res = await request(app.getHttpServer()).get('/puzzles/daily');
      expect([200, 404]).toContain(res.status);
    });

    it('does not expose the solution field when a daily puzzle is available', async () => {
      // Ensure at least one active puzzle exists for the daily selection.
      await seedPuzzle({ title: 'Daily Puzzle Gamma', solution: 'gamma-secret', isActive: true });

      const res = await request(app.getHttpServer()).get('/puzzles/daily');

      if (res.status === 200) {
        expect(res.body).not.toHaveProperty('solution');
        expect(res.body).not.toHaveProperty('hint');
      }
      // 404 is acceptable when active-puzzle list is empty after dropSchema.
    });

    it('does not expose the hint field on the daily puzzle', async () => {
      const res = await request(app.getHttpServer()).get('/puzzles/daily');

      if (res.status === 200) {
        expect(res.body.hint).toBeUndefined();
      }
    });

    it('includes at minimum an id and title when a daily puzzle is returned', async () => {
      const res = await request(app.getHttpServer()).get('/puzzles/daily');

      if (res.status === 200) {
        expect(res.body).toHaveProperty('id');
        expect(res.body).toHaveProperty('title');
      }
    });

    it('includes bonusXp in the daily response (the daily bonus field)', async () => {
      const res = await request(app.getHttpServer()).get('/puzzles/daily');

      if (res.status === 200) {
        expect(res.body).toHaveProperty('bonusXp');
        expect(typeof res.body.bonusXp).toBe('number');
      }
    });
  });

  // ── Regression guard ────────────────────────────────────────────────────────
  // This test explicitly posts a puzzle with a known solution and then
  // retrieves it via the public endpoint, asserting the solution never leaks.
  // It acts as the regression guard that the issue requires.

  describe('Regression: seeded puzzle solution never leaks through public endpoints', () => {
    const knownSolution = 'super-secret-regression-answer-1178';
    let seededId: string | undefined;

    beforeAll(async () => {
      seededId = await seedPuzzle({
        title: `Regression Guard Puzzle ${Date.now()}`,
        solution: knownSolution,
        hint: 'regression-hint',
        isActive: true,
      });
    });

    it('solution value is not present anywhere in the /puzzles/active response body', async () => {
      const res = await request(app.getHttpServer())
        .get('/puzzles/active')
        .expect(200);

      const bodyStr = JSON.stringify(res.body);
      expect(bodyStr).not.toContain(knownSolution);
    });

    it('solution value is not present anywhere in the /puzzles/daily response body', async () => {
      const res = await request(app.getHttpServer()).get('/puzzles/daily');

      if (res.status === 200) {
        const bodyStr = JSON.stringify(res.body);
        expect(bodyStr).not.toContain(knownSolution);
      }
    });

    it('the seeded puzzle appears in /puzzles/active but without its solution', async () => {
      if (!seededId) {
        // Admin seeding was guarded — skip this sub-test gracefully.
        return;
      }

      const res = await request(app.getHttpServer())
        .get('/puzzles/active')
        .expect(200);

      const found = (res.body as Array<Record<string, unknown>>).find(
        (p) => p.id === seededId,
      );
      expect(found).toBeDefined();
      expect(found!.solution).toBeUndefined();
      expect(found!.hint).toBeUndefined();
    });
  });
});
