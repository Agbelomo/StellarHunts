import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { instanceToPlain, plainToInstance } from 'class-transformer';
import request from 'supertest';
import { AuditLogService } from '../audit-log/audit-log.service';
import { DailyPuzzleDto, PublicPuzzleDto } from './dto/public-puzzle.dto';
import { PuzzleController } from './puzzle.controller';
import { PuzzleDifficulty } from './puzzle-difficulty.enum';
import { Puzzle } from './puzzle.entity';
import { PuzzleService } from './puzzle.service';

describe('Public puzzle endpoint serialization (#1177)', () => {
  const samplePuzzle: Puzzle = {
    id: '550e8400-e29b-41d4-a716-446655440000',
    title: 'Base64 Prefix',
    description: 'Identify the start of a Base64-encoded Stellar keyword.',
    difficulty: PuzzleDifficulty.EASY,
    hint: 'SECRET_HINT_MUST_NOT_LEAK',
    solution: 'SECRET_SOLUTION_MUST_NOT_LEAK',
    rewardId: 'reward-123',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-02T00:00:00.000Z'),
  };

  describe('DTO serialization whitelisting', () => {
    it('PublicPuzzleDto excludes solution, hint, and non-whitelisted fields', () => {
      const dto = plainToInstance(
        PublicPuzzleDto,
        { ...samplePuzzle, internalNotes: 'hidden' },
        { excludeExtraneousValues: true },
      );
      const serialized = instanceToPlain(dto, {
        excludeExtraneousValues: true,
      });

      expect(serialized).toEqual({
        id: samplePuzzle.id,
        title: samplePuzzle.title,
        description: samplePuzzle.description,
        difficulty: samplePuzzle.difficulty,
        rewardId: samplePuzzle.rewardId,
        createdAt: samplePuzzle.createdAt,
        updatedAt: samplePuzzle.updatedAt,
      });
      expect(serialized).not.toHaveProperty('solution');
      expect(serialized).not.toHaveProperty('hint');
      expect(serialized).not.toHaveProperty('isActive');
      expect(serialized).not.toHaveProperty('internalNotes');
    });

    it('DailyPuzzleDto excludes solution, hint, and non-whitelisted fields', () => {
      const dto = plainToInstance(
        DailyPuzzleDto,
        { ...samplePuzzle, day: '2026-01-15', bonusXp: 50 },
        { excludeExtraneousValues: true },
      );
      const serialized = instanceToPlain(dto, {
        excludeExtraneousValues: true,
      });

      expect(serialized).toEqual({
        id: samplePuzzle.id,
        title: samplePuzzle.title,
        description: samplePuzzle.description,
        difficulty: samplePuzzle.difficulty,
        day: '2026-01-15',
        bonusXp: 50,
      });
      expect(serialized).not.toHaveProperty('solution');
      expect(serialized).not.toHaveProperty('hint');
      expect(serialized).not.toHaveProperty('isActive');
    });
  });

  describe('HTTP responses via PuzzleController + ClassSerializerInterceptor', () => {
    let app: INestApplication;
    const puzzleRepository = {
      find: jest.fn(),
      findOne: jest.fn(),
    };
    const auditLogService = {
      createLog: jest.fn(),
    };

    beforeAll(async () => {
      const moduleRef: TestingModule = await Test.createTestingModule({
        controllers: [PuzzleController],
        providers: [
          PuzzleService,
          { provide: getRepositoryToken(Puzzle), useValue: puzzleRepository },
          { provide: AuditLogService, useValue: auditLogService },
        ],
      }).compile();

      app = moduleRef.createNestApplication();
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    beforeEach(() => {
      jest.clearAllMocks();
      puzzleRepository.find.mockResolvedValue([samplePuzzle]);
    });

    it('GET /puzzles/active omits solution and hint from response payload', async () => {
      const res = await request(app.getHttpServer())
        .get('/puzzles/active')
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(1);
      expect(res.body[0]).toMatchObject({
        id: samplePuzzle.id,
        title: samplePuzzle.title,
        description: samplePuzzle.description,
        difficulty: samplePuzzle.difficulty,
        rewardId: samplePuzzle.rewardId,
      });
      expect(res.body[0]).not.toHaveProperty('solution');
      expect(res.body[0]).not.toHaveProperty('hint');
      expect(JSON.stringify(res.body)).not.toContain(samplePuzzle.solution);
      expect(JSON.stringify(res.body)).not.toContain(samplePuzzle.hint!);
    });

    it('GET /puzzles/daily omits solution and hint from response payload', async () => {
      const res = await request(app.getHttpServer())
        .get('/puzzles/daily')
        .expect(200);

      expect(res.body).toMatchObject({
        id: samplePuzzle.id,
        title: samplePuzzle.title,
        description: samplePuzzle.description,
        difficulty: samplePuzzle.difficulty,
      });
      expect(typeof res.body.day).toBe('string');
      expect(typeof res.body.bonusXp).toBe('number');
      expect(res.body).not.toHaveProperty('solution');
      expect(res.body).not.toHaveProperty('hint');
      expect(JSON.stringify(res.body)).not.toContain(samplePuzzle.solution);
      expect(JSON.stringify(res.body)).not.toContain(samplePuzzle.hint!);
    });
  });
});
